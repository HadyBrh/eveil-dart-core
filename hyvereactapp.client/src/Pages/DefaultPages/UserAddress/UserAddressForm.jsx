/* eslint-disable react-hooks/exhaustive-deps */
import AddressForm from '../../../Components/AddressForm';

const UserAddressForm = ({ formData, setFormData, errors, auxData }) => {

    return (
        <AddressForm
            formData={formData}
            setFormData={setFormData}
            errors={errors}
            auxData={auxData}
            apiPrefix="/api/ItemAddress"
        />
    );
}

export default UserAddressForm;